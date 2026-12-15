import { render, screen } from "@testing-library/react";
import {
  AdminProgressProvider,
  useAdminProgress,
  useAdminProgressState,
} from "@/contexts/admin-progress-context";

function Reporter({ busy }: { busy: boolean }) {
  useAdminProgress(busy);
  return null;
}

function BusyProbe() {
  const { isBusy } = useAdminProgressState();
  return <span data-testid="busy">{String(isBusy)}</span>;
}

describe("AdminProgressProvider", () => {
  it("keeps the bar busy while any reporter is still busy", () => {
    const view = render(
      <AdminProgressProvider>
        <BusyProbe />
        <Reporter busy={false} />
        <Reporter busy={false} />
      </AdminProgressProvider>,
    );
    expect(screen.getByTestId("busy")).toHaveTextContent("false");

    view.rerender(
      <AdminProgressProvider>
        <BusyProbe />
        <Reporter busy={true} />
        <Reporter busy={true} />
      </AdminProgressProvider>,
    );
    expect(screen.getByTestId("busy")).toHaveTextContent("true");

    // One reporter finishing must not clear another reporter's busy state.
    view.rerender(
      <AdminProgressProvider>
        <BusyProbe />
        <Reporter busy={false} />
        <Reporter busy={true} />
      </AdminProgressProvider>,
    );
    expect(screen.getByTestId("busy")).toHaveTextContent("true");

    view.rerender(
      <AdminProgressProvider>
        <BusyProbe />
        <Reporter busy={true} />
        <Reporter busy={false} />
      </AdminProgressProvider>,
    );
    expect(screen.getByTestId("busy")).toHaveTextContent("true");

    view.rerender(
      <AdminProgressProvider>
        <BusyProbe />
        <Reporter busy={false} />
        <Reporter busy={false} />
      </AdminProgressProvider>,
    );
    expect(screen.getByTestId("busy")).toHaveTextContent("false");
  });

  it("clears a reporter's busy state when it unmounts", () => {
    function Probe({ showReporter }: { showReporter: boolean }) {
      return (
        <AdminProgressProvider>
          <BusyProbe />
          {showReporter && <Reporter busy={true} />}
        </AdminProgressProvider>
      );
    }
    const view = render(<Probe showReporter={true} />);
    expect(screen.getByTestId("busy")).toHaveTextContent("true");

    view.rerender(<Probe showReporter={false} />);
    expect(screen.getByTestId("busy")).toHaveTextContent("false");
  });
});
